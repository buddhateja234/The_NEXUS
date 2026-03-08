package com.gamehub;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.mongodb.config.EnableMongoAuditing;

@SpringBootApplication
@EnableMongoAuditing
public class GameHubApplication {
    
    public static void main(String[] args) {
        SpringApplication.run(GameHubApplication.class, args);
    }
}
